'use client'

import { Fragment, useRef, useState } from 'react'
import { Campo } from '@/components/Campo'
import { CampoRango } from '@/components/Fecha'
import { CampoHora } from '@/components/Hora'
import { ETIQUETAS_FECHAS, HORAS, MEDIOS, TIPOS } from '@/lib/reservas/tipos'
import type { TipoReserva } from '@/lib/supabase/filas'
import { CamposTransporte } from './CamposTransporte'

const INCLUIBLES = Object.entries(TIPOS).filter(([k]) => k !== 'paquete')

/** "Qué incluye" de un paquete nuevo: cada parte con los campos de su tipo, como en el formulario suelto. Claves `incluidas.N.*`. */
export function PartesPaquete({ inicial, errores, viaje }: {
  inicial: [number, Record<string, string>][]
  errores: Record<string, string>
  viaje: { inicio: string; fin: string }
}) {
  const sig = useRef(Math.max(-1, ...inicial.map(([n]) => n)) + 1)
  const [partes, setPartes] = useState(() => inicial.map(([id, x]) => ({ id, tipo: x.tipo ?? '' })))
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {partes.map(({ id, tipo }, i) => {
        const x = inicial.find(([n]) => n === id)?.[1] ?? {}
        const k = (c: string) => `incluidas.${id}.${c}`
        const error = (c: string) => errores[k(c)] && <small role="alert">{errores[k(c)]}</small>
        const t = tipo as TipoReserva
        const horas = HORAS[t]
        return (
          <fieldset key={id} className="panel" style={{ border: '1.5px dashed var(--rule)', borderRadius: 'var(--r)', padding: 12 }}>
            <legend className="vh">Parte {i + 1}</legend>
            <label className="field">
              <span>Tipo</span>
              {/* no controlado: el reset del form después de mandar devuelve un select controlado a "Elegí" */}
              <select name={k('tipo')} defaultValue={tipo} onChange={(e) => setPartes(partes.map((p) => (p.id === id ? { id, tipo: e.target.value } : p)))}>
                <option value="">Elegí</option>
                {INCLUIBLES.map(([v, d]) => <option key={v} value={v}>{d.etiqueta}</option>)}
              </select>
              {error('tipo')}
            </label>
            {tipo === 'transporte' && (
              <label className="field">
                <span>Medio</span>
                <select name={k('medio')} defaultValue={x.medio ?? ''}>
                  <option value="">Elegí</option>
                  {Object.entries(MEDIOS).map(([v, m]) => <option key={v} value={v}>{m}</option>)}
                </select>
                {error('medio')}
              </label>
            )}
            {/* Nombre y Ciudad quedan montados al cambiar el tipo: conservan lo escrito */}
            <div key="titulo" className="field">
              <Campo etiqueta={tipo === 'transporte' ? 'Nombre (opcional)' : 'Nombre'} name={k('titulo')} defaultValue={x.titulo ?? ''} error={errores[k('titulo')]}
                aria-describedby={tipo === 'transporte' ? k('ayuda') : undefined} />
              {tipo === 'transporte' && <small id={k('ayuda')} className="mute sm">Si lo dejás vacío, se arma con el recorrido: Buenos Aires → Miami.</small>}
            </div>
            <Campo key="ciudad" etiqueta="Ciudad" name={k('ciudad')} defaultValue={x.ciudad ?? ''} error={errores[k('ciudad')]} />
            {/* con la key del tipo, los campos del tipo anterior se desmontan y no se mandan */}
            <Fragment key={`cuando-${tipo}`}>
              {tipo === 'transporte' ? (
                <CamposTransporte prefijo={k('')} viaje={viaje} errores={errores}
                  valores={Object.fromEntries(Object.entries(x).map(([c, y]) => [k(c), y]))} />
              ) : (
                <>
                  <CampoRango viaje={viaje} names={[k('inicio'), k('fin')]} etiquetas={ETIQUETAS_FECHAS[t] ?? ['Desde', 'Hasta']}
                    defaultValues={[x.inicio ?? '', x.fin ?? '']} errores={[errores[k('inicio')], errores[k('fin')]]} />
                  {horas && (
                    <div className="pair dos">
                      <CampoHora etiqueta={horas[0]} name={k('inicio_hora')} defaultValue={x.inicio_hora ?? ''} />
                      <CampoHora etiqueta={horas[1]} name={k('fin_hora')} defaultValue={x.fin_hora ?? ''} />
                    </div>
                  )}
                </>
              )}
            </Fragment>
            <button type="button" className="btn" aria-label={`Eliminá la parte ${i + 1}`} onClick={() => setPartes(partes.filter((p) => p.id !== id))}>Eliminá</button>
          </fieldset>
        )
      })}
      <button type="button" className="todo" onClick={() => setPartes([...partes, { id: sig.current++, tipo: '' }])}>Agregá algo incluido</button>
    </div>
  )
}
