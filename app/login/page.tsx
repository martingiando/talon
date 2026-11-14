import type { Metadata } from 'next'
import { CabezaPase } from '@/components/CabezaPase'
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
        {invitacion
          ? <CabezaPase titulo="Te invitaron a un viaje" bajada="Entrá con tu mail y te sumás: las reservas, los pagos y el día a día, en un lugar." />
          : <CabezaPase titulo={<><span>Tus viajes,</span> <span>con lo que falta pagar</span> <span>y lo que toca hoy</span></>}
            bajada="Reservas, pagos y el día a día, en un lugar. También sin conexión." />}
      </FormularioLogin>
    </main>
  )
}
