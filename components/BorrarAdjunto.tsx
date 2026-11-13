'use client'

import { useActionState } from 'react'

export function BorrarAdjunto({ nombre, accion }: { nombre: string; accion: () => Promise<{ error?: string }> }) {
  const [estado, enviar, pendiente] = useActionState(async () => accion(), {} as { error?: string })
  return (
    <form action={enviar}>
      <button className="linkbtn" disabled={pendiente} aria-label={`Borrá ${nombre}`}>Borrá</button>
      {estado.error && <small className="err" role="alert">{estado.error}</small>}
    </form>
  )
}
