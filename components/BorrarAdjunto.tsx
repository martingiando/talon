'use client'

import { useActionState } from 'react'

export function BorrarAdjunto({ nombre, accion }: { nombre: string; accion: () => Promise<{ error?: string }> }) {
  const [estado, enviar, pendiente] = useActionState(async () => accion(), {} as { error?: string })
  return (
    // contents: el botón y el error son celdas de la fila (.adjunto), así el error va debajo sin desarmarla
    <form action={enviar} className="contents">
      <button className="linkbtn" disabled={pendiente} aria-label={`Eliminá ${nombre}`}>Eliminá</button>
      {estado.error && <small className="err" role="alert">{estado.error}</small>}
    </form>
  )
}
