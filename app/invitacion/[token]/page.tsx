import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CabezaPase } from '@/components/CabezaPase'
import { UUID } from '@/lib/dias/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import { unirme } from './acciones'

export const metadata: Metadata = { title: 'Te invitaron a un viaje' }

export default async function Invitacion({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!UUID.test(token)) redirect('/?invitacion=invalida')
  const supabase = await crearClienteServidor()
  const { data } = await supabase.rpc('ver_invitacion', { p_token: token }).maybeSingle()
  if (!data) redirect('/?invitacion=invalida')
  if (data.ya_integrante) redirect(`/viajes/${data.viaje_id}`)
  return (
    <main className="entrada">
      <div className="pase-entrada">
        <CabezaPase titulo="Te invitaron a un viaje" bajada={data.nombre} />
        <div className="pasos">
          <form className="paso" action={unirme.bind(null, token)}>
            <button className="btn solid wide alto">Unirme al viaje</button>
          </form>
        </div>
      </div>
    </main>
  )
}
