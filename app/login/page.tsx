import type { Metadata, ResolvingMetadata } from 'next'
import { CabezaPase } from '@/components/CabezaPase'
import { destinoSeguro } from '@/lib/destino'
import { FormularioLogin } from './FormularioLogin'

type Props = { searchParams: Promise<{ next?: string; error?: string }> }

const INVITADO = 'Entrá con tu mail y te sumás: las reservas, los pagos y el día a día, en un lugar.'
const esInvitacion = (next?: string) => destinoSeguro(next).startsWith('/invitacion/')

// un link de invitación sin sesión cae acá: al compartirlo, la vista previa dice que es una invitación
export async function generateMetadata({ searchParams }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  if (!esInvitacion((await searchParams).next)) return { title: 'Entrá' }
  const { openGraph } = await parent
  return { title: 'Entrá', openGraph: { ...openGraph, title: 'Te invitaron a un viaje', description: INVITADO } }
}

export default async function Login({ searchParams }: Props) {
  const { next, error } = await searchParams
  const destino = destinoSeguro(next)
  return (
    <main className="entrada">
      <FormularioLogin next={destino} error={error}>
        {esInvitacion(next)
          ? <CabezaPase titulo="Te invitaron a un viaje" bajada={INVITADO} />
          : <CabezaPase titulo={<><span>Tus viajes,</span> <span>con lo que falta pagar</span> <span>y lo que toca hoy</span></>}
            bajada="Reservas, pagos y el día a día, en un lugar. Lo de hoy y los vouchers, también sin conexión." />}
      </FormularioLogin>
    </main>
  )
}
