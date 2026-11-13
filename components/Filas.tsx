'use client'

import { useRef, useState } from 'react'

export type CampoFila = { nombre: string; etiqueta: string; type?: string; opciones?: Record<string, string> }

/** Filas repetibles con claves `prefijo.N.campo` (se leen con `filas()` en el servidor). */
export function Filas({ prefijo, campos, inicial, agregar, errores = {} }: {
  prefijo: string
  campos: CampoFila[]
  inicial: [number, Record<string, string>][]
  agregar: string
  errores?: Record<string, string>
}) {
  const sig = useRef(Math.max(-1, ...inicial.map(([n]) => n)) + 1)
  const [ids, setIds] = useState(() => inicial.map(([n]) => n))
  const valores = (id: number) => inicial.find(([n]) => n === id)?.[1] ?? {}
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {ids.map((id) => (
        <fieldset key={id} className="panel" style={{ border: '1.5px dashed var(--rule)', borderRadius: 'var(--r)', padding: 12 }}>
          {campos.map((c) => {
            const name = `${prefijo}.${id}.${c.nombre}`
            const error = errores[`${prefijo}.${id}.${c.nombre}`]
            return (
              <label key={c.nombre} className="field">
                <span>{c.etiqueta}</span>
                {c.opciones ? (
                  <select name={name} defaultValue={valores(id)[c.nombre] ?? ''}>
                    <option value="">Elegí</option>
                    {Object.entries(c.opciones).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                ) : (
                  <input name={name} type={c.type ?? 'text'} defaultValue={valores(id)[c.nombre] ?? ''} aria-invalid={error ? true : undefined} />
                )}
                {error && <small role="alert">{error}</small>}
              </label>
            )
          })}
          <button type="button" className="btn" onClick={() => setIds(ids.filter((x) => x !== id))}>Sacá</button>
        </fieldset>
      ))}
      <button type="button" className="todo" onClick={() => setIds([...ids, sig.current++])}>{agregar}</button>
    </div>
  )
}
