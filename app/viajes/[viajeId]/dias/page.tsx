import { notFound } from 'next/navigation'
import { coloresDeCiudad, nochesDelViaje } from '@/lib/ciudades'
import { armarDias } from '@/lib/dias/armar'
import { crearClienteServidor, viajeDe } from '@/lib/supabase/server'
import { tituloViaje } from '@/lib/titulo'
import { Dias } from './Dias'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Días')
}

export default async function PaginaDias({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [{ data: viaje, error: e1 }, { data: reservas, error: e2 }, { data: planes, error: e3 }] = await Promise.all([
    viajeDe(viajeId),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('planes').select('*').eq('viaje_id', viajeId),
  ])
  const fallo = e1 ?? e2 ?? e3
  if (fallo) throw fallo
  if (!viaje) notFound()
  const { dias, fuera, ciudades } = armarDias({ viaje, reservas: reservas ?? [], planes: planes ?? [] })
  // mismo orden que el Resumen (las noches en orden), así cada ciudad tiene el mismo color en las dos pantallas
  const colores = Object.fromEntries(coloresDeCiudad(nochesDelViaje(viaje, reservas ?? []).map((n) => n.ciudad)))

  const titulos = new Map((reservas ?? []).map((r) => [r.id, r.titulo]))
  // un plan sigue vinculado a su reserva aunque ya no esté reservada: se queda en la lista para que guardar no lo desvincule
  const vinculadas = new Set((planes ?? []).map((p) => p.reserva_id))
  const opciones = (reservas ?? []).filter((r) => r.estado === 'reservada' || vinculadas.has(r.id)).map((r) => ({
    id: r.id, titulo: r.titulo, tipo: r.tipo, inicio: r.inicio, fin: r.fin, paquete: (r.incluida_en && titulos.get(r.incluida_en)) || null,
  }))

  return (
    <>
      <h1 className="vh">Días</h1>
      <Dias viajeId={viajeId} viaje={{ inicio: viaje.inicio, fin: viaje.fin }} dias={dias} fuera={fuera}
        ciudades={ciudades} colores={colores} reservas={opciones} />
    </>
  )
}
