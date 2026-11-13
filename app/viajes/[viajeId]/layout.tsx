import { notFound } from 'next/navigation'
import { Barra } from '@/components/Barra'
import { RecienProvider } from '@/components/Recien'
import { crearClienteServidor } from '@/lib/supabase/server'

export default async function LayoutViaje({ children, params }: { children: React.ReactNode; params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const { data: viaje, error } = await supabase.from('viajes').select('id, nombre').eq('id', viajeId).maybeSingle()
  if (error) throw error
  if (!viaje) notFound()
  return (
    <RecienProvider>
      <Barra viaje={viaje} />
      <main className="wrap">{children}</main>
    </RecienProvider>
  )
}
