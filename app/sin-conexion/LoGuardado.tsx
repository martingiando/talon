'use client'

import Link from 'next/link'
import { useRegistro } from '@/components/Guardado'

/** Links a lo que sí está guardado: Hoy y Días del viaje guardado, y Mis viajes. */
export function LoGuardado() {
  const viajeId = useRegistro()?.viajeId
  return (
    <div className="actions">
      {viajeId && <Link className="btn solid" href={`/viajes/${viajeId}/hoy`}>Hoy</Link>}
      {viajeId && <Link className="btn" href={`/viajes/${viajeId}/dias`}>Días</Link>}
      <Link className={viajeId ? 'btn' : 'btn solid'} href="/">Mis viajes</Link>
    </div>
  )
}
