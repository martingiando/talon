'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const PESTANAS = [
  { ruta: 'reservas', texto: 'Reservas' },
  { ruta: 'pagos', texto: 'Pagos' },
]

function Pestanas({ id }: { id: string }) {
  const pathname = usePathname()
  return (
    <nav className="tabs" aria-label="Secciones del viaje">
      {PESTANAS.map(({ ruta, texto }) => {
        const href = `/viajes/${id}/${ruta}`
        const activa = pathname === href || pathname.startsWith(`${href}/`)
        return <Link key={ruta} href={href} aria-current={activa ? 'page' : undefined}>{texto}</Link>
      })}
    </nav>
  )
}

export function Barra({ viaje }: { viaje?: { id: string; nombre: string } }) {
  return (
    <header className="bar">
      <Link className="brand" href="/">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/talon-mark.svg" alt="Talón" />
        <span aria-hidden="true">Talón</span>
      </Link>
      {viaje ? (
        <>
          <h1 className="trip"><Link href={`/viajes/${viaje.id}/editar`}>{viaje.nombre}</Link></h1>
          <Pestanas id={viaje.id} />
        </>
      ) : (
        <form action="/salir" method="post" style={{ marginLeft: 'auto' }}>
          <button className="btn">Salí</button>
        </form>
      )}
    </header>
  )
}
