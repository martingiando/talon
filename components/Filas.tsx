'use client'

import { useRef, useState } from 'react'
import { CampoRango } from '@/components/Fecha'

export type CampoFila = { nombre: string; etiqueta: string; type?: string; opciones?: Record<string, string>; par?: boolean /* va en la misma fila que el campo anterior */; rango?: { nombre: string; etiqueta: string } /* segundo extremo: el campo se dibuja como un CampoRango */; conHora?: boolean }

/** Filas repetibles con claves `prefijo.N.campo` (se leen con `filas()` en el servidor). */
export function Filas({ prefijo, campos, inicial, agregar, quitar, errores = {}, viaje }: {
  prefijo: string
  campos: CampoFila[]
  inicial: [number, Record<string, string>][]
  agregar: string
  quitar: string // 'el tramo' → "Eliminá el tramo 2"
  errores?: Record<string, string>
  viaje?: { inicio: string; fin: string }
}) {
  const sig = useRef(Math.max(-1, ...inicial.map(([n]) => n)) + 1)
  const [ids, setIds] = useState(() => inicial.map(([n]) => n))
  const valores = (id: number) => inicial.find(([n]) => n === id)?.[1] ?? {}
  const fila = quitar.replace(/^\S+ /, '') // 'el tramo' → 'tramo': cada fila se llama "Tramo 2"
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {ids.map((id, i) => (
        <fieldset key={id} className="panel" style={{ border: '1.5px dashed var(--rule)', borderRadius: 'var(--r)', padding: 12 }}>
          <legend className="vh">{fila[0].toUpperCase() + fila.slice(1)} {i + 1}</legend>
          {campos.reduce<CampoFila[][]>((g, c) => (c.par ? g[g.length - 1].push(c) : g.push([c]), g), []).map((grupo) => {
            const campos = grupo.map((c) => {
              const name = `${prefijo}.${id}.${c.nombre}`
              const error = errores[name]
              if (c.rango) {
                const n2 = `${prefijo}.${id}.${c.rango.nombre}`
                return <CampoRango key={c.nombre} etiquetas={[c.etiqueta, c.rango.etiqueta]} names={[name, n2]} conHora={c.conHora} viaje={viaje}
                  defaultValues={[valores(id)[c.nombre] ?? '', valores(id)[c.rango.nombre] ?? '']} errores={[error, errores[n2]]} />
              }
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
            })
            return grupo.length > 1 ? <div key={grupo[0].nombre} className="pair dos">{campos}</div> : campos
          })}
          <button type="button" className="btn" aria-label={`Eliminá ${quitar} ${i + 1}`} onClick={() => setIds(ids.filter((x) => x !== id))}>Eliminá</button>
        </fieldset>
      ))}
      <button type="button" className="todo" onClick={() => setIds([...ids, sig.current++])}>{agregar}</button>
    </div>
  )
}
