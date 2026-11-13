import Link from 'next/link'

export default async function Reservas({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <p className="mute">Todavía no cargaron reservas.</p>
      <Link className="btn solid" href={`/viajes/${viajeId}/reservas/nueva`}>Agregá una reserva</Link>
    </div>
  )
}
