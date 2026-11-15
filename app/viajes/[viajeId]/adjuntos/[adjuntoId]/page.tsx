import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Volver } from '@/components/Volver'
import { UUID } from '@/lib/dias/leer'
import { archivoDe } from '@/lib/archivos'
import { tituloViaje } from '@/lib/titulo'
import { crearClienteServidor } from '@/lib/supabase/server'

type Params = { params: Promise<{ viajeId: string; adjuntoId: string }> }

// una sola consulta para el título y la página
const adjuntoDe = cache(async (viajeId: string, adjuntoId: string) => {
  if (!UUID.test(adjuntoId)) return null
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.from('adjuntos').select('nombre, tipo_mime, reserva_id, reservas(titulo)')
    .eq('id', adjuntoId).eq('viaje_id', viajeId).maybeSingle()
  if (error) throw error
  return data
})

export async function generateMetadata({ params }: Params) {
  const { viajeId, adjuntoId } = await params
  return tituloViaje(viajeId, (await adjuntoDe(viajeId, adjuntoId))?.nombre ?? 'Voucher')
}

export default async function Adjunto({ params }: Params) {
  const { viajeId, adjuntoId } = await params
  const a = await adjuntoDe(viajeId, adjuntoId)
  if (!a) notFound()
  const src = archivoDe(viajeId, adjuntoId)
  return (
    <div className="adj">
      <Volver href={`/viajes/${viajeId}/reservas/${a.reserva_id}`} texto={a.reservas?.titulo ?? 'Reserva'} />
      <h1 className="adj-t">{a.nombre}</h1>
      {a.tipo_mime.startsWith('image/')
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="adj-img" alt={a.nombre} src={src} />
        // shortcut: iOS puede mostrar solo la primera página de un PDF en un iframe; si pasa, cambiar a pdf.js
        : <iframe className="adj-pdf" title={a.nombre} src={src} />}
    </div>
  )
}
