'use client'

import { useId } from 'react'

/** Un viaje donde organizás y viajan otros: elegir quién sigue. El nombre del viaje es la leyenda del grupo. */
export function ElegirSucesor({ nombre, candidatos, valor, onCambio }: {
  nombre: string
  candidatos: { id: string; nombre: string }[]
  valor: string | undefined
  onCambio: (id: string) => void
}) {
  const grupo = useId()
  return (
    <fieldset className="field"><legend>{nombre}</legend>
      <div className="chips">
        {candidatos.map((c) => (
          <label key={c.id} className="chip">
            <input type="radio" name={grupo} value={c.id} checked={valor === c.id} onChange={() => onCambio(c.id)} />
            <span>{c.nombre}</span>
          </label>
        ))}
      </div></fieldset>
  )
}
