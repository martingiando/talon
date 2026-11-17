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
        return <Link key={texto} href={href} data-visita={ruta.slice(1) || undefined} aria-current={activa ? 'page' : undefined}>{texto}</Link>
      })}
    </nav>
  )
}

/** El equipaje es de cada uno, no del viaje compartido: va arriba y no en las pestañas. Sin señal se lee, así que no es solo-red. */
function IconoValija({ viajeId }: { viajeId: string }) {
  const href = `/viajes/${viajeId}/valija`
  return (
    <Link className="ajustes" href={href} data-visita="equipaje" aria-label="Tu equipaje" title="Tu equipaje" aria-current={usePathname() === href ? 'page' : undefined}>
      <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m3 7 2 2 4-4" /><path d="m3 17 2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" />
      </svg>
    </Link>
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
          <IconoValija viajeId={viaje.id} />
          <Link className="ajustes solo-red" href={`/viajes/${viaje.id}/editar`} aria-label="Ajustes del viaje" title="Ajustes del viaje">
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </Link>
          <Pestanas viaje={viaje} hoy={hoy} />
        </>
      ) : null}
    </header>
  )
}
