'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { Campo } from '@/components/Campo'
import type { Estado } from './acciones'

/** En tu fila de "Viajan": un <details> que despliega el campo ahí mismo, y abre aunque no haya JavaScript.
 *  La acción llega ya atada desde el servidor: un .bind() acá da una referencia nueva en cada render, y sin
 *  JavaScript, al volver del envío, React se suspende en ella una y otra vez y la respuesta nunca sale. */
export function FormularioNombre({ accion, nombre }: { accion: (prev: Estado, form: FormData) => Promise<Estado>; nombre: string }) {
  const [estado, enviar, pendiente] = useActionState(accion, null)
  const [descartado, setDescartado] = useState<Estado>(null) // el error que Cancelar ya sacó
  const error = estado === descartado ? null : estado
  const desplegable = useRef<HTMLDetailsElement>(null)
  const guardando = useRef(false)

  // el foco no queda en un botón escondido: vuelve al enlace
  const plegar = () => {
    desplegable.current!.open = false
    desplegable.current!.querySelector('summary')!.focus()
  }

  useEffect(() => {
    if (guardando.current && !pendiente && !estado) plegar() // guardó bien: el nombre nuevo ya está en la fila
    guardando.current = pendiente
  }, [pendiente, estado])

  return (
    <details ref={desplegable} className="mi-nombre" onToggle={(e) => { if (e.currentTarget.open) e.currentTarget.querySelector<HTMLInputElement>('[name=nombre]')!.focus() }}>
      <summary className="linkbtn">Cambiá tu nombre en este viaje</summary>
      <form action={enviar}>
        {error?.errores.general && <p className="err" role="alert">{error.errores.general}</p>}
        <Campo etiqueta="Tu nombre en este viaje" name="nombre" maxLength={60} defaultValue={nombre} error={error?.errores.nombre} aria-describedby="solo-este-viaje" />
        <p id="solo-este-viaje" className="mute sm">Solo cambia en este viaje.</p>
        <div className="actions">
          <button className="btn solid" disabled={pendiente}>Guardá</button>
          <button type="button" className="btn" onClick={(e) => { e.currentTarget.form!.reset(); setDescartado(estado); plegar() }}>Cancelar</button>
        </div>
      </form>
    </details>
  )
}
