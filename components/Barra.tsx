'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useHoy } from './useHoy'

const PESTANAS = [
  { ruta: '', texto: 'Resumen' },
  { ruta: '/dias', texto: 'Días' },
  { ruta: '/reservas', texto: 'Reservas' },
  { ruta: '/pagos', texto: 'Pagos' },
]

type Viaje = { id: string; nombre: string; inicio: string; fin: string }

function Pestanas({ viaje, hoy: servidor }: { viaje: Viaje; hoy?: string }) {
  const pathname = usePathname()
  const hoy = useHoy(servidor ?? null)
  // durante el viaje, Hoy toma el lugar del Resumen
  const pestanas = hoy && viaje.inicio <= hoy && hoy <= viaje.fin ? [{ ruta: '/hoy', texto: 'Hoy' }, ...PESTANAS.slice(1)] : PESTANAS
  return (
    <nav className="tabs" aria-label="Secciones del viaje">
      {pestanas.map(({ ruta, texto }) => {
        const href = `/viajes/${viaje.id}${ruta}`
        // Resumen solo en /viajes/<id> exacto: sus hijos (editar, integrantes) no son el Resumen
        const activa = pathname === href || (!!ruta && pathname.startsWith(`${href}/`))
        return <Link key={texto} href={href} aria-current={activa ? 'page' : undefined}>{texto}</Link>
      })}
    </nav>
  )
}

export function Barra({ viaje, hoy }: { viaje?: Viaje; hoy?: string }) {
  return (
    <header className="bar">
      <Link className="brand" href="/">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/talon-mark.svg" alt="Talón" />
        <span aria-hidden="true">Talón</span>
      </Link>
      {viaje ? (
        <>
          <span className="trip">{viaje.nombre}</span>
          <Link className="ajustes solo-red" href={`/viajes/${viaje.id}/editar`}>Ajustes</Link>
          <Pestanas viaje={viaje} hoy={hoy} />
        </>
      ) : null}
    </header>
  )
}
