'use client'

import { useActionState } from 'react'
import { Campo } from '@/components/Campo'
import { cambiarMiNombre } from './acciones'

export function FormularioNombre({ viajeId, nombre }: { viajeId: string; nombre: string }) {
  const [estado, enviar, pendiente] = useActionState(cambiarMiNombre.bind(null, viajeId), null)
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {estado?.errores.general && <p className="err" role="alert">{estado.errores.general}</p>}
      <Campo etiqueta="Tu nombre en este viaje" name="nombre" defaultValue={nombre} error={estado?.errores.nombre} />
      <button className="btn solid wide" disabled={pendiente}>Guardá</button>
    </form>
  )
}
