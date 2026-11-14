'use client'

import { borrarGuardado } from './Guardado'

/** "Salí de tu cuenta": antes de cerrar la sesión borra lo guardado en el teléfono. */
export function Salir() {
  return (
    <form
      action="/salir"
      method="post"
      className="solo-red"
      style={{ marginTop: 32, textAlign: 'center' }}
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        await borrarGuardado()
        form.submit()
      }}
    >
      <button className="linkbtn">Salí de tu cuenta</button>
    </form>
  )
}
