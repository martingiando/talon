'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'

export default function NoEncontrado() {
  const { viajeId } = useParams<{ viajeId: string }>()
  return (
    <div className="pass" style={{ marginTop: 16 }}><div className="main">
      <h1 className="title">No encontramos esto.</h1>
      <p className="mute">Puede que lo hayan eliminado o que el link esté mal.</p>
      <Link className="btn solid" href={`/viajes/${viajeId}`}>Volvé al viaje</Link>
    </div></div>
  )
}
