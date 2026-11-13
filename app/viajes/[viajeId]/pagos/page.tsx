import Link from 'next/link'

export default async function Pagos({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <p className="mute">Todavía no hay gastos. Cuando reserven algo con precio, aparece acá.</p>
      <Link className="btn solid" href={`/viajes/${viajeId}/pagos/gasto/nuevo`}>Cargá un gasto</Link>
    </div>
  )
}
