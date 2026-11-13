import { redirect } from 'next/navigation'

export default async function Viaje({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  // Plan 2: acá va el Resumen
  redirect(`/viajes/${viajeId}/pagos`)
}
