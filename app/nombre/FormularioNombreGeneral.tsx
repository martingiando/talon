'use client'

import { useActionState, useEffect } from 'react'
import { guardarNombre } from './acciones'

export function FormularioNombreGeneral({ next, nombre }: { next: string; nombre: string }) {
  const [estado, guardar, guardando] = useActionState(guardarNombre, {})
  useEffect(() => { if (estado.destino) location.replace(estado.destino) }, [estado.destino])
  const yendo = guardando || Boolean(estado.destino)
  return (
    // <form action> no controlado, como el paso 1 del login: con un error, React lo resetea a lo que se escribió
    <form className="paso" action={guardar}>
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span>Tu nombre</span>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- la pantalla es solo este campo */}
        <input name="nombre" autoComplete="name" maxLength={60} required autoFocus
          defaultValue={estado.nombre ?? nombre} aria-invalid={estado.error ? true : undefined} />
      </label>
      {estado.error && <p className="err" role="alert">{estado.error}</p>}
      <button className="btn solid wide alto" disabled={yendo}>{yendo ? 'Guardando…' : 'Guardar'}</button>
    </form>
  )
}
