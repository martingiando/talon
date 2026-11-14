import { notFound } from 'next/navigation'
import { Barra } from '@/components/Barra'
import { RecienProvider } from '@/components/Recien'
import { viajeDe } from '@/lib/supabase/server'

export default async function LayoutViaje({ children, params }: { children: React.ReactNode; params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const { data: viaje, error } = await viajeDe(viajeId)
  if (error) throw error
  if (!viaje) notFound()
  return (
    <RecienProvider>
      <Barra viaje={viaje} />
      <main className="wrap">{children}</main>
    </RecienProvider>
  )
}
