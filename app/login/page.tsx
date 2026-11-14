import type { Metadata } from 'next'
import { destinoSeguro } from '@/lib/destino'
import { FormularioLogin } from './FormularioLogin'

export const metadata: Metadata = { title: 'Entrá' }

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams
  const destino = destinoSeguro(next)
  const invitacion = destino.startsWith('/invitacion/')
  return (
    <main className="entrada">
      <FormularioLogin next={destino} error={error}>
        <header className="pase-cabeza">
          <div className="pase-marca">
            <span className="marca">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/talon-mark.svg" alt="" width={34} height={34} />
              Talón
            </span>
            <span className="pase-clase">Pase de entrada</span>
          </div>
          <h1>{invitacion ? 'Te invitaron a un viaje' : <><span>Tus viajes,</span> <span>con lo que falta pagar</span> <span>y lo que toca hoy</span></>}</h1>
          <p>{invitacion
            ? 'Entrá con tu mail y te sumás: las reservas, los pagos y el día a día, en un lugar.'
            : 'Reservas, pagos y el día a día, en un lugar. También sin conexión.'}</p>
        </header>
      </FormularioLogin>
    </main>
  )
}
