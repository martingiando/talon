'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Campo } from '@/components/Campo'
import { cambiarMiNombre } from './acciones'

/** En tu fila de "Viajan": un <details> que despliega el campo ahí mismo, y abre aunque no haya JavaScript. */
export function FormularioNombre({ viajeId, nombre }: { viajeId: string; nombre: string }) {
  const [estado, enviar, pendiente] = useActionState(cambiarMiNombre.bind(null, viajeId), null)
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
        {estado?.errores.general && <p className="err" role="alert">{estado.errores.general}</p>}
        <Campo etiqueta="Tu nombre en este viaje" name="nombre" defaultValue={nombre} error={estado?.errores.nombre} aria-describedby="solo-este-viaje" />
        <p id="solo-este-viaje" className="mute sm">Solo cambia en este viaje.</p>
        <div className="actions">
          <button className="btn solid" disabled={pendiente}>Guardá</button>
          <button type="button" className="btn" onClick={(e) => { e.currentTarget.form!.reset(); plegar() }}>Cancelar</button>
        </div>
      </form>
    </details>
  )
}
